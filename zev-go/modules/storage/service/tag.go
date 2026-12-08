package service

import (
	"errors"
	"strings"

	"zev-go/modules/storage/dto"
	"zev-go/modules/storage/entity"
	"zev-go/pkg/datascope"

	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

// TagService 负责文件标签的定义与批量绑定
type TagService struct {
	db *gorm.DB
}

func NewTagService(db *gorm.DB) *TagService {
	return &TagService{db: db}
}

func (s *TagService) List(scope *datascope.Scope) ([]dto.TagRes, error) {
	var tags []entity.StorageTag
	if err := s.db.Scopes(datascope.Apply(scope, datascope.Options{})).
		Order("id ASC").
		Find(&tags).Error; err != nil {
		return nil, err
	}
	if len(tags) == 0 {
		return []dto.TagRes{}, nil
	}

	ids := make([]uint, 0, len(tags))
	for _, t := range tags {
		ids = append(ids, t.ID)
	}
	var counts []struct {
		TagID     uint
		FileCount int64
	}
	_ = s.db.Table("storage_file_tags").
		Select("storage_file_tags.tag_id, COUNT(*) AS file_count").
		Joins("JOIN storage_files ON storage_files.id = storage_file_tags.file_id AND storage_files.deleted_at IS NULL").
		Where("storage_file_tags.tag_id IN ?", ids).
		Group("storage_file_tags.tag_id").
		Scan(&counts).Error
	countMap := make(map[uint]int64, len(counts))
	for _, c := range counts {
		countMap[c.TagID] = c.FileCount
	}

	res := make([]dto.TagRes, 0, len(tags))
	for _, t := range tags {
		res = append(res, dto.TagRes{
			ID:        t.ID,
			Name:      t.Name,
			Color:     t.Color,
			FileCount: countMap[t.ID],
			CreatedAt: t.CreatedAt,
		})
	}
	return res, nil
}

func (s *TagService) Create(req dto.TagCreateReq, scope *datascope.Scope) (*dto.TagRes, error) {
	name := strings.TrimSpace(req.Name)
	if name == "" {
		return nil, errors.New("标签名称不能为空")
	}
	color := strings.TrimSpace(req.Color)
	if color == "" {
		color = "zinc"
	}
	tag := entity.StorageTag{
		Name:  name,
		Color: color,
	}
	if scope != nil {
		tag.DeptID = scope.DeptID
		tag.CreatedBy = scope.UserID
	}
	if err := s.db.Create(&tag).Error; err != nil {
		return nil, err
	}
	return &dto.TagRes{
		ID:        tag.ID,
		Name:      tag.Name,
		Color:     tag.Color,
		CreatedAt: tag.CreatedAt,
	}, nil
}

func (s *TagService) Update(req dto.TagUpdateReq, scope *datascope.Scope) (*dto.TagRes, error) {
	var tag entity.StorageTag
	if err := s.db.Scopes(datascope.Apply(scope, datascope.Options{})).First(&tag, req.ID).Error; err != nil {
		return nil, err
	}
	if !datascope.CanAccessRecord(scope, tag.DeptID, tag.CreatedBy) {
		return nil, errors.New("无权编辑该标签")
	}
	name := strings.TrimSpace(req.Name)
	color := strings.TrimSpace(req.Color)
	if color == "" {
		color = tag.Color
	}
	if err := s.db.Model(&tag).Updates(map[string]any{
		"name":  name,
		"color": color,
	}).Error; err != nil {
		return nil, err
	}
	return &dto.TagRes{
		ID:        tag.ID,
		Name:      name,
		Color:     color,
		CreatedAt: tag.CreatedAt,
	}, nil
}

func (s *TagService) Delete(id uint, scope *datascope.Scope) error {
	var tag entity.StorageTag
	if err := s.db.Scopes(datascope.Apply(scope, datascope.Options{})).First(&tag, id).Error; err != nil {
		return err
	}
	if !datascope.CanAccessRecord(scope, tag.DeptID, tag.CreatedBy) {
		return errors.New("无权删除该标签")
	}
	return s.db.Transaction(func(tx *gorm.DB) error {
		if err := tx.Where("tag_id = ?", id).Delete(&entity.StorageFileTag{}).Error; err != nil {
			return err
		}
		return tx.Delete(&tag).Error
	})
}

func (s *TagService) BindFiles(req dto.FileTagBindReq, scope *datascope.Scope) error {
	var files []entity.StorageFile
	if err := s.db.Scopes(datascope.Apply(scope, datascope.Options{})).Where("id IN ?", req.FileIDs).Find(&files).Error; err != nil {
		return err
	}
	if len(files) == 0 {
		return errors.New("未找到可操作的文件")
	}
	for _, f := range files {
		if !datascope.CanAccessRecord(scope, f.DeptID, f.CreatedBy) {
			return errors.New("包含无权修改标签的文件")
		}
	}

	mode := req.Mode
	if mode == "" {
		mode = "replace"
	}

	return s.db.Transaction(func(tx *gorm.DB) error {
		switch mode {
		case "replace":
			if err := tx.Where("file_id IN ?", req.FileIDs).Delete(&entity.StorageFileTag{}).Error; err != nil {
				return err
			}
			if len(req.TagIDs) == 0 {
				return nil
			}
			return insertFileTags(tx, req.FileIDs, req.TagIDs)
		case "add":
			if len(req.TagIDs) == 0 {
				return nil
			}
			return insertFileTags(tx, req.FileIDs, req.TagIDs)
		case "remove":
			if len(req.TagIDs) == 0 {
				return nil
			}
			return tx.Where("file_id IN ? AND tag_id IN ?", req.FileIDs, req.TagIDs).Delete(&entity.StorageFileTag{}).Error
		default:
			return errors.New("不支持的标签绑定模式")
		}
	})
}

func insertFileTags(tx *gorm.DB, fileIDs, tagIDs []uint) error {
	rows := make([]entity.StorageFileTag, 0, len(fileIDs)*len(tagIDs))
	for _, fid := range fileIDs {
		for _, tid := range tagIDs {
			if fid > 0 && tid > 0 {
				rows = append(rows, entity.StorageFileTag{FileID: fid, TagID: tid})
			}
		}
	}
	if len(rows) == 0 {
		return nil
	}
	return tx.Clauses(clause.OnConflict{DoNothing: true}).Create(&rows).Error
}
