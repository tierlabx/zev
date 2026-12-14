import request from "../request";

export interface DashboardHeartbeatRes {
	hour: string;
	total: number;
	failed: number;
}

export interface DashboardHealthRes {
	apiUsage: number;
	dbResponse: number;
	dbLatency: number;
	memoryUsage: number;
	cpuUsage: number;
}

export interface DashboardRes {
	heartbeats: DashboardHeartbeatRes[];
	health: DashboardHealthRes;
}

export const getDashboardStats = () => {
	return request.get<DashboardRes>("/system/dashboard/stats");
};
