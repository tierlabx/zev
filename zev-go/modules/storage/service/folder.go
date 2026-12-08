package service

import (
	"errors"
	"fmt"
	"strings"

	"zev-go/modules/storage/dto"
	"zev-go/modules/storage/entity"
	"zev-go/pkg/datascope"

	"gorm.io/gorm"
)

// FolderService 负责虚拟文件夹树管理（物化路径维护与防环检测）
type FolderService struct {
	db *gorm.DB
}

func NewFolderService(db *gorm.DB) *FolderService {
	return &FolderService{db: db}
}

func (s *FolderService) Tree(scope *datascope.Scope) ([]*dto.FolderNodeRes, error) {
	var folders []entity.StorageFolder
	if err := s.db.Scopes(datascope.Apply(scope, datascope.Options{})).
		Order("sort ASC, id ASC").
		Find(&folders).Error; err != nil {
		return nil, err
	}

	// 统计各文件夹直属未删除文件数
	var counts []struct {
		FolderID  uint
		FileCount int64
	}
	_ = s.db.Model(&entity.StorageFile{}).
		Scopes(applyReadableFileScope(scope)).
		Select("folder_id, COUNT(*) AS file_count").
		Group("folder_id").
		Scan(&counts).Error
	countMap := make(map[uint]int64, len(counts))
	for _, c := range counts {
		countMap[c.FolderID] = c.FileCount
	}

	nodeMap := make(map[uint]*dto.FolderNodeRes, len(folders))
	for _, f := range folders {
		nodeMap[f.ID] = &dto.FolderNodeRes{
			ID:        f.ID,
			ParentID:  f.ParentID,
			Name:      f.Name,
			Path:      f.Path,
			Sort:      f.Sort,
			FileCount: countMap[f.ID],
			CreatedAt: f.CreatedAt,
			Children:  make([]*dto.FolderNodeRes, 0),
		}
	}

	roots := make([]*dto.FolderNodeRes, 0)
	for _, f := range folders {
		node := nodeMap[f.ID]
		if f.ParentID > 0 {
			if parent, ok := nodeMap[f.ParentID]; ok {
				parent.Children = append(parent.Children, node)
				continue
			}
		}
		roots = append(roots, node)
	}
	return roots, nil
}

func (s *FolderService) Create(req dto.FolderCreateReq, scope *datascope.Scope) (*dto.FolderNodeRes, error) {
	name := strings.TrimSpace(req.Name)
	if name == "" || strings.ContainsAny(name, `/\`) {
		return nil, errors.New("文件夹名称不能为空且不能包含斜杠")
	}

	parentPath := "/"
	if req.ParentID > 0 {
		var parent entity.StorageFolder
		if err := s.db.Scopes(datascope.Apply(scope, datascope.Options{})).First(&parent, req.ParentID).Error; err != nil {
			return nil, errors.New("上级文件夹不存在或无访问权限")
		}
		parentPath = parent.Path
	}

	var dup int64
	if err := s.db.Model(&entity.StorageFolder{}).
		Where("parent_id = ? AND name = ?", req.ParentID, name).
		Count(&dup).Error; err != nil {
		return nil, err
	}
	if dup > 0 {
		return nil, errors.New("同级目录下已存在同名文件夹")
	}

	folder := entity.StorageFolder{
		ParentID: req.ParentID,
		Name:     name,
		Path:     parentPath,
		Sort:     req.Sort,
	}
	if scope != nil {
		folder.DeptID = scope.DeptID
		folder.CreatedBy = scope.UserID
	}

	err := s.db.Transaction(func(tx *gorm.DB) error {
		if err := tx.Create(&folder).Error; err != nil {
			return err
		}
		folder.Path = fmt.Sprintf("%s%d/", parentPath, folder.ID)
		return tx.Model(&folder).Update("path", folder.Path).Error
	})
	if err != nil {
		return nil, err
	}

	return &dto.FolderNodeRes{
		ID:        folder.ID,
		ParentID:  folder.ParentID,
		Name:      folder.Name,
		Path:      folder.Path,
		Sort:      folder.Sort,
		CreatedAt: folder.CreatedAt,
		Children:  make([]*dto.FolderNodeRes, 0),
	}, nil
}

func (s *FolderService) Update(req dto.FolderUpdateReq, scope *datascope.Scope) (*dto.FolderNodeRes, error) {
	name := strings.TrimSpace(req.Name)
	if name == "" || strings.ContainsAny(name, `/\`) {
		return nil, errors.New("文件夹名称不能为空且不能包含斜杠")
	}
	var folder entity.StorageFolder
	if err := s.db.Scopes(datascope.Apply(scope, datascope.Options{})).First(&folder, req.ID).Error; err != nil {
		return nil, err
	}
	if !datascope.CanAccessRecord(scope, folder.DeptID, folder.CreatedBy) {
		return nil, errors.New("无权修改该文件夹")
	}

	var dup int64
	if err := s.db.Model(&entity.StorageFolder{}).
		Where("parent_id = ? AND name = ? AND id <> ?", folder.ParentID, name, folder.ID).
		Count(&dup).Error; err != nil {
		return nil, err
	}
	if dup > 0 {
		return nil, errors.New("同级目录下已存在同名文件夹")
	}

	if err := s.db.Model(&folder).Updates(map[string]any{
		"name": name,
		"sort": req.Sort,
	}).Error; err != nil {
		return nil, err
	}
	return &dto.FolderNodeRes{
		ID:        folder.ID,
		ParentID:  folder.ParentID,
		Name:      name,
		Path:      folder.Path,
		Sort:      req.Sort,
		CreatedAt: folder.CreatedAt,
		Children:  make([]*dto.FolderNodeRes, 0),
	}, nil
}

func (s *FolderService) Move(req dto.FolderMoveReq, scope *datascope.Scope) error {
	var folder entity.StorageFolder
	if err := s.db.Scopes(datascope.Apply(scope, datascope.Options{})).First(&folder, req.ID).Error; err != nil {
		return err
	}
	if !datascope.CanAccessRecord(scope, folder.DeptID, folder.CreatedBy) {
		return errors.New("无权移动该文件夹")
	}
	if req.ParentID == folder.ID {
		return errors.New("不能将文件夹移动到自身")
	}
	if folder.ParentID == req.ParentID {
		return nil
	}

	newParentPath := "/"
	if req.ParentID > 0 {
		var parent entity.StorageFolder
		if err := s.db.Scopes(datascope.Apply(scope, datascope.Options{})).First(&parent, req.ParentID).Error; err != nil {
			return errors.New("目标父文件夹不存在")
		}
		if strings.HasPrefix(parent.Path, folder.Path) {
			return errors.New("不能将文件夹移动到其子文件夹下")
		}
		newParentPath = parent.Path
	}

	var dup int64
	if err := s.db.Model(&entity.StorageFolder{}).
		Where("parent_id = ? AND name = ? AND id <> ?", req.ParentID, folder.Name, folder.ID).
		Count(&dup).Error; err != nil {
		return err
	}
	if dup > 0 {
		return errors.New("目标目录下已存在同名文件夹")
	}

	oldPath := folder.Path
	newPath := fmt.Sprintf("%s%d/", newParentPath, folder.ID)

	return s.db.Transaction(func(tx *gorm.DB) error {
		if err := tx.Model(&folder).Updates(map[string]any{
			"parent_id": req.ParentID,
			"path":      newPath,
		}).Error; err != nil {
			return err
		}
		var children []entity.StorageFolder
		if err := tx.Where("path LIKE ? AND id <> ?", oldPath+"%", folder.ID).Find(&children).Error; err != nil {
			return err
		}
		for _, ch := range children {
			updatedChildPath := newPath + strings.TrimPrefix(ch.Path, oldPath)
			if err := tx.Model(&ch).Update("path", updatedChildPath).Error; err != nil {
				return err
			}
		}
		return nil
	})
}

func (s *FolderService) Delete(id uint, scope *datascope.Scope) error {
	var folder entity.StorageFolder
	if err := s.db.Scopes(datascope.Apply(scope, datascope.Options{})).First(&folder, id).Error; err != nil {
		return err
	}
	if !datascope.CanAccessRecord(scope, folder.DeptID, folder.CreatedBy) {
		return errors.New("无权删除该文件夹")
	}

	var childCount int64
	if err := s.db.Model(&entity.StorageFolder{}).Where("parent_id = ?", id).Count(&childCount).Error; err != nil {
		return err
	}
	if childCount > 0 {
		return errors.New("请先删除或移出子文件夹")
	}

	var fileCount int64
	if err := s.db.Model(&entity.StorageFile{}).Where("folder_id = ?", id).Count(&fileCount).Error; err != nil {
		return err
	}
	if fileCount > 0 {
		return errors.New("文件夹内仍有文件，请先移动或删除文件")
	}

	return s.db.Delete(&folder).Error
}
