package service

import (
	"fmt"
	"time"

	"zev-go/modules/system/dto"

	"gorm.io/gorm"
)

// hourBucket 单小时聚合结果
type hourBucket struct {
	Bucket time.Time
	Total  int64
	Failed int64
}

// hourSeries 以 Unix 秒(整点)为键的小时聚合序列
type hourSeries map[int64]hourBucket

// failedByStatus 统计 status=0（失败/异常）的聚合表达式
const failedByStatus = "SUM(CASE WHEN status = 0 THEN 1 ELSE 0 END)"

// hourlyCounts 以小时为粒度聚合一张表在 since 之后的记录数。
// 为什么按小时查询：整点边界在数据库会话时区与 Go 进程时区之间一致，避免跨日错位。
func hourlyCounts(db *gorm.DB, model any, timeCol, failedExpr string, scope func(*gorm.DB) *gorm.DB, since time.Time) hourSeries {
	var rows []hourBucket
	db.Model(model).Scopes(scope).
		Select(fmt.Sprintf("date_trunc('hour', %s) AS bucket, COUNT(*) AS total, %s AS failed", timeCol, failedExpr)).
		Where(timeCol+" >= ?", since).
		Group("bucket").
		Scan(&rows)

	series := make(hourSeries, len(rows))
	for _, r := range rows {
		series[r.Bucket.Unix()] = r
	}
	return series
}

// buildHeartbeats 生成最近 24 小时（含当前小时）的操作心跳
func buildHeartbeats(now time.Time, opers hourSeries) []dto.DashboardHeartbeatRes {
	current := now.Truncate(time.Hour)
	beats := make([]dto.DashboardHeartbeatRes, 0, 24)
	for i := 23; i >= 0; i-- {
		hour := current.Add(-time.Duration(i) * time.Hour)
		b := opers[hour.Unix()]
		beats = append(beats, dto.DashboardHeartbeatRes{
			Hour:   hour.In(time.Local).Format("15:00"),
			Total:  b.Total,
			Failed: b.Failed,
		})
	}
	return beats
}
