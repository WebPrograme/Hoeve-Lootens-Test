export type MenuItemID = `${string}-${string}`;

export interface MenuItem {
	ID: MenuItemID;
	Name: string;
	ImageURL?: string;
	Price: number;
	Available: boolean;
	Category: MenuCategory;
}

export type MenuCategory = string;

export interface Menu {
	Items: {
		[category: MenuCategory]: MenuItem[];
	};
}

export type OrderID = `${string}-${string}`;

export enum OrderStatus {
	Pending = 'Pending',
	Paid = 'Paid',
	Started = 'Started',
	Completed = 'Completed',
	Deleted = 'Deleted',
}

export interface Order<T extends OrderStatus> {
	ID: OrderID;
	TableNumber: number;
	Items: {
		MenuItemID: MenuItemID;
		Quantity: number;
	}[];
	Status: T;
	CreatedAt: string; // ISO 8601 date string
	UpdatedAt: string; // ISO 8601 date string
}
