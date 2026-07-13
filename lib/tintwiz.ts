const TEST_MODE = process.env.TEST_MODE === "true";
const TINTWIZ_API_KEY = process.env.TINTWIZ_API_KEY;

export interface TintWizContactInput {
  name: string;
  email?: string;
  phone?: string;
}

export interface TintWizJobInput {
  customerId: string;
  serviceType: string;
  vehicleDetails?: string;
  notes?: string;
}

export interface TintWizContactResponse {
  id: string;
  name: string;
  email?: string;
  phone?: string;
}

export interface TintWizJobResponse {
  id: string;
  customerId: string;
  status: string;
  estimateTotal?: number;
  invoiceTotal?: number;
  jobDate?: string;
  rawData?: Record<string, unknown>;
}

/**
 * Creates or retrieves a Contact in TintWiz.
 * Operates in Demo/Mock Mode if API key is missing or TEST_MODE is active.
 */
export async function createTintWizContact(contact: TintWizContactInput): Promise<TintWizContactResponse> {
  if (!TINTWIZ_API_KEY || TEST_MODE) {
    await new Promise((resolve) => setTimeout(resolve, 300));
    return {
      id: `tw_cust_${Math.floor(Math.random() * 1000000)}`,
      name: contact.name,
      email: contact.email,
      phone: contact.phone,
    };
  }

  const response = await fetch("https://api.tintwiz.com/v1/contacts", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${TINTWIZ_API_KEY}`,
    },
    body: JSON.stringify({
      name: contact.name,
      email: contact.email,
      phone: contact.phone,
    }),
  });

  if (!response.ok) {
    throw new Error(`TintWiz API error: ${response.status} ${response.statusText}`);
  }

  const data = await response.json();
  return {
    id: data.id.toString(),
    name: data.name,
    email: data.email,
    phone: data.phone,
  };
}

/**
 * Creates a Job associated with a Contact in TintWiz.
 * Operates in Demo/Mock Mode if API key is missing or TEST_MODE is active.
 */
export async function createTintWizJob(job: TintWizJobInput): Promise<TintWizJobResponse> {
  if (!TINTWIZ_API_KEY || TEST_MODE) {
    await new Promise((resolve) => setTimeout(resolve, 400));
    return {
      id: `tw_job_${Math.floor(Math.random() * 1000000)}`,
      customerId: job.customerId,
      status: "proposal",
      estimateTotal: 599.99,
      invoiceTotal: 0.00,
      jobDate: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString().split("T")[0],
      rawData: { demo: true, source: "simulation" },
    };
  }

  const response = await fetch("https://api.tintwiz.com/v1/jobs", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${TINTWIZ_API_KEY}`,
    },
    body: JSON.stringify({
      contact_id: job.customerId,
      title: `${job.serviceType} Installation`,
      notes: `${job.vehicleDetails || ""}\n${job.notes || ""}`.trim(),
    }),
  });

  if (!response.ok) {
    throw new Error(`TintWiz API error: ${response.status} ${response.statusText}`);
  }

  const data = await response.json();
  return {
    id: data.id.toString(),
    customerId: data.contact_id.toString(),
    status: data.status || "proposal",
    estimateTotal: data.estimate_total ? parseFloat(data.estimate_total) : undefined,
    invoiceTotal: data.invoice_total ? parseFloat(data.invoice_total) : undefined,
    jobDate: data.job_date,
    rawData: data,
  };
}

/**
 * Retrieves details of a specific TintWiz Job.
 * Operates in Demo/Mock Mode if API key is missing or TEST_MODE is active.
 */
export async function getTintWizJob(jobId: string): Promise<TintWizJobResponse> {
  if (!TINTWIZ_API_KEY || TEST_MODE || jobId.startsWith("tw_job_")) {
    await new Promise((resolve) => setTimeout(resolve, 200));
    return {
      id: jobId,
      customerId: `tw_cust_${Math.floor(Math.random() * 1000000)}`,
      status: "completed",
      estimateTotal: 599.99,
      invoiceTotal: 599.99,
      jobDate: new Date().toISOString().split("T")[0],
      rawData: { demo: true, status: "completed" },
    };
  }

  const response = await fetch(`https://api.tintwiz.com/v1/jobs/${jobId}`, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${TINTWIZ_API_KEY}`,
    },
  });

  if (!response.ok) {
    throw new Error(`TintWiz API error: ${response.status} ${response.statusText}`);
  }

  const data = await response.json();
  return {
    id: data.id.toString(),
    customerId: data.contact_id.toString(),
    status: data.status || "proposal",
    estimateTotal: data.estimate_total ? parseFloat(data.estimate_total) : undefined,
    invoiceTotal: data.invoice_total ? parseFloat(data.invoice_total) : undefined,
    jobDate: data.job_date,
    rawData: data,
  };
}
