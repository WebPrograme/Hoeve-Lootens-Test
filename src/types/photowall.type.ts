export interface Image {
	ID: string;
	URL: string;
	UploadedAt: string;
}

export interface PhotoWall {
	Images: Image[];
}

export type SlideshowState = {
	photos: Image[];
	queue: Image[];
	lastReload: Date;
	lastPhotoSent: string | null;
};
