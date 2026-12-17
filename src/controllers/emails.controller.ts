import type { Request, Response } from 'express';
import { AppError, NotFoundError, ForbiddenError, UnauthorizedError, ValidationError } from '../errors.js';
import emailsService from '../services/emails.service.js';
import logger from '../helpers/logger.helper.js';
import type { EditedTemplate } from '../types/emails.type.js';

// Get all sended emails
export const getSendedEmails = async (req: Request, res: Response) => {
	const offset = parseInt(req.query.offset as string);
	const count = parseInt(req.query.count as string);

	const sendedEmails = await emailsService.getSendedEmails(offset, count);
	if (!sendedEmails) {
		throw new NotFoundError('No sended emails found');
	}

	res.status(200).json(sendedEmails);
};

// Get sended email by id
export const getSendedEmailById = async (req: Request, res: Response) => {
	const id = req.params.id as string;

	const sendedEmail = await emailsService.getSendedEmailById(id);
	if (!sendedEmail) {
		throw new NotFoundError(`No sended email found with id ${id}`);
	}

	res.status(200).json(sendedEmail);
};

// Get templates
export const getTemplates = async (req: Request, res: Response) => {
	const templates = await emailsService.getTemplates();
	if (!templates) {
		throw new NotFoundError('No templates found');
	}

	res.status(200).json(templates);
};

// Edit template
export const editTemplate = async (req: Request, res: Response) => {
	const template = req.body as EditedTemplate;

	const updatedTemplate = await emailsService.editTemplate(template);

	if (!updatedTemplate) {
		throw new NotFoundError(`No template found with name ${template.TemplateName}`);
	}

	res.status(200).json({ message: `Template ${template.TemplateName} updated successfully`, updatedTemplate });
};

// Resend email
export const resendEmail = async (req: Request, res: Response) => {
	const HTML = req.body.HTML;
	const Subject = req.body.Subject;
	const Tag = req.body.Tag;
	const NewEmail = req.body.NewEmail;

	await emailsService.resendEmail(HTML, Subject, Tag, NewEmail);
	res.status(200).json({ message: 'Email resend successfully' });
};
