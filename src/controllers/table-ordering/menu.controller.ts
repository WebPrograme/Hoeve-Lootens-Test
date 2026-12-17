import service from '../../services/table-ordering/menu.service.js';
import logger from '../../helpers/logger.helper.js';
import { generateUniqueID } from '../../helpers/general.helper.js';
import type { Request, Response } from 'express';
import type { Menu, MenuItem, MenuCategory } from '../../types/table-ordering.type.js';
import { NotFoundError, AppError } from '../../errors.js';

// Get menu
export const getMenu = async (req: Request, res: Response) => {
	const menu: Menu = await service.getMenu();
	res.status(200).json(menu);
};

// Get available menu items
export const getAvailableMenuItems = async (req: Request, res: Response) => {
	const menu: Menu = await service.getAvailableMenuItems();

	res.status(200).json(menu);
};

// Add menu item
export const addMenuItem = async (req: Request, res: Response) => {
	const menuItem: Omit<MenuItem, 'ID'> = req.body;
	const newMenuItem: MenuItem = { ...menuItem, ID: generateUniqueID() };

	const addedMenuItem = await service.addMenuItem(newMenuItem);

	if (!addedMenuItem) {
		throw new AppError(500, 'Failed to add menu item');
	}

	// Log the addition of the new menu item
	logger.addLog(
		{
			Category: 'Menu',
			Action: 'Add Menu Item',
			Description: `Added a new menu item with Name: ${newMenuItem.Name}`,
			DeepInfo: { newMenuItem },
		},
		req,
	);

	res.status(201).json({ message: 'Menu item added successfully' });
};

// Update menu item
export const updateMenuItem = async (req: Request, res: Response) => {
	const menuItem: MenuItem = req.body as MenuItem;

	// Validate that the menu item has an ID and if it exists in the database before attempting to update it
	if (!menuItem.ID) {
		throw new AppError(400, 'Menu item ID is required for update');
	}

	const existingMenuItem = await service.getMenuItemById(menuItem.ID);
	if (!existingMenuItem) {
		throw new NotFoundError(`Menu item with ID ${menuItem.ID} not found`);
	}

	// Call the service to update the menu item
	const updatedMenuItem = await service.updateMenuItem(menuItem);

	if (!updatedMenuItem) {
		throw new NotFoundError(`Menu item with ID ${menuItem.ID} not found`);
	}

	// If the menu item has an image and it has changed, delete the old image file from the server
	if (existingMenuItem.ImageURL && existingMenuItem.ImageURL !== updatedMenuItem.ImageURL) {
		await service.removeFileFromStorage(existingMenuItem.ImageURL);
	}

	// Log the update of the menu item
	logger.addLog(
		{
			Category: 'Menu',
			Action: 'Update Menu Item',
			Description: `Updated menu item with ID: ${menuItem.ID}`,
			DeepInfo: { updatedMenuItem },
		},
		req,
	);

	res.status(200).json({ message: 'Menu item updated successfully' });
};

// Delete menu item
export const deleteMenuItem = async (req: Request, res: Response) => {
	const { id } = req.params as { id: string };

	// Validate that the menu item exists in the database before attempting to delete it
	const existingMenuItem = await service.getMenuItemById(id);
	if (!existingMenuItem) {
		throw new NotFoundError(`Menu item with ID ${id} not found`);
	}

	// Call the service to delete the menu item
	await service.deleteMenuItem(id);

	// If the menu item has an image, delete the image file from the server
	if (existingMenuItem.ImageURL) {
		await service.removeFileFromStorage(existingMenuItem.ImageURL);
	}

	// Log the deletion of the menu item
	logger.addLog(
		{
			Category: 'Menu',
			Action: 'Delete Menu Item',
			Description: `Deleted menu item with ID: ${id}`,
			DeepInfo: { deletedMenuItem: existingMenuItem },
		},
		req,
	);

	res.status(200).json({ message: 'Menu item deleted successfully' });
};

// Set menu item availability
export const setMenuItemAvailability = async (req: Request, res: Response) => {
	const { ID, Available } = req.body as { ID: string; Available: boolean };

	// Validate that the menu item exists in the database before attempting to update its availability
	const existingMenuItem = await service.getMenuItemById(ID);

	if (!existingMenuItem) {
		throw new NotFoundError(`Menu item with ID ${ID} not found`);
	}

	// Update the availability of the menu item
	const updatedMenuItem = { ...existingMenuItem, Available: Available };
	await service.updateMenuItem(updatedMenuItem);

	// Log the change in availability of the menu item
	logger.addLog(
		{
			Category: 'Menu',
			Action: 'Set Menu Item Availability',
			Description: `Set availability of menu item with ID: ${ID} to ${Available}`,
			DeepInfo: { updatedMenuItem },
		},
		req,
	);

	res.status(200).json({ message: 'Menu item availability updated successfully' });
};
