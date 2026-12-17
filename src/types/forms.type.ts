export interface FormField {
	Name: string;
	Type: 'text' | 'email' | 'number' | 'textarea' | 'hidden' | 'date' | 'tel' | 'stars';
	Label: string;
	Placeholder?: string;
}

export interface Form {
	ID: string;
	Name: string;
	Fields: Record<string, FormField>;
	SubmitLabel: string;
	SuccessMessage: string;
	ErrorMessage: string;
	EmailAlert?: {
		Enabled: boolean;
		Recipient: string;
	};
}

export interface FormWithSubmissions extends Form {
	Submissions: Record<string, FormSubmission>;
}

export interface FormSubmission {
	ID: string;
	FormId: string;
	CreatedAt: string;
	Values: Record<FormField['Name'], string | number | boolean>;
	SubmittedAt: Date;
}
