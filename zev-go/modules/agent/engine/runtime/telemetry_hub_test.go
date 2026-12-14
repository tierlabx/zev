package runtime

import (
	"testing"
	"time"

	"zev-go/pkg/datascope"
)

func TestTelemetryHub_DataScopeIsolationAndClose(t *testing.T) {
	hub := NewTelemetryHub()

	adminCh, cancelAdmin := hub.Subscribe(&datascope.Scope{
		UserID:       1,
		IsSuperAdmin: true,
		AllData:      true,
		DataScope:    datascope.ScopeAll,
	})
	defer cancelAdmin()

	dept20Ch, cancelDept20 := hub.Subscribe(&datascope.Scope{
		UserID:    2,
		DeptID:    20,
		DeptIDs:   []uint{20},
		DataScope: datascope.ScopeDept,
	})
	defer cancelDept20()

	self3Ch, cancelSelf3 := hub.Subscribe(&datascope.Scope{
		UserID:      3,
		DeptID:      10,
		IncludeSelf: true,
		DataScope:   datascope.ScopeSelf,
	})
	defer cancelSelf3()

	nilCh, cancelNil := hub.Subscribe(nil)
	defer cancelNil()

	// 向部门 10 / 用户 3 广播事件：admin 与 self3 应收到，dept20 与 nil 不应收到
	hub.Publish(10, 3, TelemetryEvent{
		EventType: "run_started",
		RunID:     42,
		AgentName: "巡检助手",
		NodeID:    "agent",
		Channel:   "agent",
		Status:    "running",
	})

	select {
	case evt := <-adminCh:
		if evt.RunID != 42 || evt.NodeID != "agent" {
			t.Fatalf("unexpected admin event: %+v", evt)
		}
	case <-time.After(200 * time.Millisecond):
		t.Fatal("expected admin to receive event")
	}

	select {
	case evt := <-self3Ch:
		if evt.RunID != 42 {
			t.Fatalf("unexpected self3 event: %+v", evt)
		}
	case <-time.After(200 * time.Millisecond):
		t.Fatal("expected self3 to receive event")
	}

	select {
	case evt := <-dept20Ch:
		t.Fatalf("dept20 must not receive dept10 event, got: %+v", evt)
	case <-time.After(30 * time.Millisecond):
	}

	select {
	case evt := <-nilCh:
		t.Fatalf("nil scope must not receive event, got: %+v", evt)
	case <-time.After(30 * time.Millisecond):
	}

	// 关闭 Hub 应安全关闭剩余通道且不再接收新事件
	hub.Close()
	hub.Publish(10, 3, TelemetryEvent{EventType: "run_completed", RunID: 43})

	if _, ok := <-adminCh; ok {
		t.Fatal("expected adminCh closed after hub.Close()")
	}
}
