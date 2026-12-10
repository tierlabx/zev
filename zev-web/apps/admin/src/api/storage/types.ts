export type StorageDriver = "local" | "s3";

export type StoragePreset = "local" | "rustfs" | "oss" | "cos" | "r2" | "aws" | "custom";

export type FileCategory = "image" | "video" | "audio" | "document" | "archive" | "code" | "other";

export type FileVisibility = "private" | "public" | "dept";

export interface StorageConfig {
	id: number;
	name: string;
	driver: StorageDriver;
	preset: StoragePreset;
	endpoint: string;
	public_endpoint: string;
	custom_domain: string;
	region: string;
	bucket: string;
	base_path: string;
	path_prefix: string;
	use_path_style: boolean;
	access_key_masked: string;
	secret_key_masked: string;
	is_default: boolean;
	status: number;
	max_file_size_mb: number;
	allowed_exts: string;
	remark: string;
	file_count: number;
	used_bytes: number;
	created_at: string;
	updated_at: string;
}

export interface StorageConfigOption {
	id: number;
	name: string;
	driver: StorageDriver;
	preset: StoragePreset;
	is_default: boolean;
	max_file_size_mb: number;
	allowed_exts: string;
}

export interface StorageConfigFormPayload {
	id?: number;
	name: string;
	driver: StorageDriver;
	preset: StoragePreset;
	endpoint: string;
	public_endpoint: string;
	custom_domain: string;
	region: string;
	bucket: string;
	base_path: string;
	path_prefix: string;
	use_path_style: boolean;
	access_key: string;
	secret_key: string;
	is_default: boolean;
	status: number;
	max_file_size_mb: number;
	allowed_exts: string;
	remark: string;
}

export interface StorageConfigPingResult {
	reachable: boolean;
	latency_ms: number;
	message: string;
}

export interface StorageFolderNode {
	id: number;
	parent_id: number;
	name: string;
	path: string;
	sort: number;
	file_count: number;
	created_at: string;
	children: StorageFolderNode[];
}

export interface StorageTag {
	id: number;
	name: string;
	color: string;
	file_count: number;
	created_at: string;
}

export interface FileTagBrief {
	id: number;
	name: string;
	color: string;
}

export interface StorageFileItem {
	id: number;
	folder_id: number;
	folder_name: string;
	config_id: number;
	config_name: string;
	driver: StorageDriver | string;
	name: string;
	ext: string;
	mime_type: string;
	category: FileCategory;
	size: number;
	sha256: string;
	bucket: string;
	object_key: string;
	visibility: FileVisibility;
	biz_type: string;
	biz_id: string;
	created_by: number;
	tags: FileTagBrief[];
	preview_url: string;
	download_url: string;
	thumb_url?: string;
	duration?: number;
	created_at: string;
	updated_at: string;
	deleted_at?: string;
}

export interface PageResult<T> {
	list: T[];
	total: number;
}

export interface FileCheckHashResult {
	matched: boolean;
	file?: StorageFileItem;
}

export interface FileAccessURLResult {
	url: string;
	expires_in: number;
}

export interface UploadedPartInfo {
	part_number: number;
	etag: string;
	size: number;
}

export interface UploadInitResult {
	instant_matched: boolean;
	instant_file?: StorageFileItem;
	task_uuid: string;
	upload_mode: "s3_presign" | "local_backend";
	chunk_size: number;
	total_parts: number;
	uploaded_parts: UploadedPartInfo[];
	resumed: boolean;
}

export interface UploadPartURLItem {
	part_number: number;
	url: string;
}

export interface UploadPartURLsResult {
	upload_mode: "s3_presign" | "local_backend";
	parts: UploadPartURLItem[];
}
