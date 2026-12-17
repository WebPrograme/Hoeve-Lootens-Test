import { initializeApp, type Credential, cert, type ServiceAccount } from 'firebase-admin/app';
import { getStorage, getDownloadURL } from 'firebase-admin/storage';
import { getFirestore } from 'firebase-admin/firestore';
import { getAuth } from 'firebase-admin/auth';
import { getDatabase } from 'firebase-admin/database';
import dotenv from 'dotenv';

dotenv.config({
	quiet: true,
});

const serviceAccount = {
	type: 'service_account',
	project_id: 'hoeve-lootens-497f9',
	private_key_id: '8cf76c1dff24e5bfbe6ee8c44eb606c761a72e32',
	private_key: (process.env.FIREBASE_PRIVATE_KEY as string).replace(/\\n/g, '\n'),
	client_email: 'hoeve-lootens-node@hoeve-lootens-497f9.iam.gserviceaccount.com',
	client_id: '105963784356953278314',
	auth_uri: 'https://accounts.google.com/o/oauth2/auth',
	token_uri: 'https://oauth2.googleapis.com/token',
	auth_provider_x509_cert_url: 'https://www.googleapis.com/oauth2/v1/certs',
	client_x509_cert_url: 'https://www.googleapis.com/robot/v1/metadata/x509/hoeve-lootens-node%40hoeve-lootens-497f9.iam.gserviceaccount.com',
};

initializeApp({
	credential: cert(serviceAccount as ServiceAccount),
	databaseURL: process.env.FIREBASE_DATABASE_URL as string,
	storageBucket: 'hoeve-lootens-497f9.appspot.com',
});

const firestore = getFirestore();
const auth = getAuth();
const storage = getStorage();
const db = getDatabase();

export { firestore, auth, storage, getDownloadURL, db };
