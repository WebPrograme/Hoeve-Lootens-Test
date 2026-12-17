import { storage } from '../../configs/firebase.js';
import repo from '../../repositories/table-ordering.repository.js';
import type { Menu, MenuItem } from '../../types/table-ordering.type.js';

// Get menu
export const getMenu = async (): Promise<Menu> => {
	const menuItems: MenuItem[] = await repo.getMenuItems();
	const menu: Menu = { Items: {} };

	Object.values(menuItems ?? {}).forEach((item) => {
		const category = item.Category;
		menu.Items[category] ??= [];
		menu.Items[category].push(item);
	});

	return menu;
};

// Get available menu items
export const getAvailableMenuItems = async (): Promise<Menu> => {
	const menuItems: MenuItem[] = await repo.getMenuItems();
	const menu: Menu = { Items: {} };

	Object.values(menuItems ?? {}).forEach((item) => {
		if (!item.Available) return; // Skip unavailable items
		const category = item.Category;
		menu.Items[category] ??= [];
		menu.Items[category].push(item);
	});

	return menu;
};

// Get flattened menu items
export const getFlattenedMenuItems = async (): Promise<MenuItem[]> => {
	const menuItems: MenuItem[] = await repo.getMenuItems();
	return menuItems;
};

// Get menu item by ID
export const getMenuItemById = async (id: string): Promise<MenuItem | null> => {
	const menuItem: MenuItem | null = await repo.getMenuItem(id);
	return menuItem || null;
};

// Add menu item
export const addMenuItem = async (menuItem: MenuItem): Promise<MenuItem> => {
	const addedMenuItem = await repo.addMenuItem(menuItem);
	return addedMenuItem;
};

// Update menu item
export const updateMenuItem = async (menuItem: MenuItem): Promise<MenuItem | null> => {
	const updatedMenuItem = await repo.updateMenuItem(menuItem);
	return updatedMenuItem;
};

// Delete menu item
export const deleteMenuItem = async (id: string): Promise<void> => {
	await repo.deleteMenuItem(id);
};

// Remove a file from storage
const removeFileFromStorage = async (url: string) => {
	// Remove the file from Firebase Storage (parameter is the download URL)
	const filePath = (url.split('/o/')[1] as string).split('?')[0] as string; // Extract the file path from the download URL
	const decodedFilePath = decodeURIComponent(filePath); // Decode the file path
	await storage
		.bucket()
		.file(decodedFilePath)
		.delete()
		.catch((error) => {
			console.error(`Error deleting file from storage: ${error}`);
		});
};

export default { getMenu, getAvailableMenuItems, getFlattenedMenuItems, getMenuItemById, addMenuItem, updateMenuItem, deleteMenuItem, removeFileFromStorage };
