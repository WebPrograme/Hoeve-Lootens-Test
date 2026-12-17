import postmark from '../configs/postmark.js';

export const sendErrorEmail = async (failedTarget: string, data: any, postmarkError: any) => {
	await postmark.sendEmail({
		From: 'els@hoevelootens.be',
		ReplyTo: 'noreply@hoevelootens.be',
		To: 'yarne.gooris@gmail.com',
		MessageStream: 'event',
		Tag: 'Error',
		Subject: `Hoeve Lootens - Error: ${failedTarget}`,
		TextBody: `Error: ${failedTarget}\n\nData: ${JSON.stringify(data)} \n\n Time: ${new Date().toLocaleString()} \n\n Postmark Error: ${JSON.stringify(postmarkError)}`,
	});

	return { status: 200, result: 'Sent' };
};

export const sendEmailWithHTML = async (email: string, Subject: string, HTML: string, Tag: string) => {
	await postmark.sendEmail({
		From: 'els@hoevelootens.be',
		ReplyTo: 'noreply@hoevelootens.be',
		Subject: Subject,
		To: email,
		MessageStream: 'event',
		Tag: Tag,
		HtmlBody: HTML,
		TrackOpens: true,
	});
};
