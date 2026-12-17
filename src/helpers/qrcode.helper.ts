import QRCode from 'qrcode';
import { storage, getDownloadURL } from '../configs/firebase.js';

// Create QR Code
const createQRCode = async (userCode: string, event: string, ID: string) => {
	const url = await QRCode.toDataURL(`{"UserCode": "${userCode}", "Event": "${event}", "ID": "${ID}"}`);
	await storage
		.bucket()
		.file(`QR-Codes/${userCode}.png`)
		.save(Buffer.from(url.split(',')[1] as string, 'base64'), {
			contentType: 'image/png',
		});

	return await getDownloadURL(storage.bucket().file(`QR-Codes/${userCode}.png`));
};

export default createQRCode;
