package presence

import (
	"sort"
	"sync"
	"time"
)

type Entry struct {
	UserID     uint
	LastActive time.Time
}

var (
	mu      sync.RWMutex
	entries = make(map[uint]time.Time)
)

// Touch 记录用户的最近活跃时间
func Touch(userID uint) {
	if userID == 0 {
		return
	}
	now := time.Now()
	mu.Lock()
	entries[userID] = now
	mu.Unlock()
}

// Remove 用户主动退出登录时立即移出在线集合
func Remove(userID uint) {
	if userID == 0 {
		return
	}
	mu.Lock()
	delete(entries, userID)
	mu.Unlock()
}

// ActiveEntries 返回在 ttl 窗口内活跃的用户列表（按最近活跃时间倒序）
func ActiveEntries(ttl time.Duration) []Entry {
	cutoff := time.Now().Add(-ttl)
	mu.Lock()
	defer mu.Unlock()

	result := make([]Entry, 0, len(entries))
	for uid, ts := range entries {
		if ts.Before(cutoff) {
			delete(entries, uid)
			continue
		}
		result = append(result, Entry{
			UserID:     uid,
			LastActive: ts,
		})
	}

	sort.Slice(result, func(i, j int) bool {
		if result[i].LastActive.Equal(result[j].LastActive) {
			return result[i].UserID < result[j].UserID
		}
		return result[i].LastActive.After(result[j].LastActive)
	})
	return result
}
