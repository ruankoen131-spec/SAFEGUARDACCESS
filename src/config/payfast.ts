
export const payfastConfig = {
  merchantId: process.env.NEXT_PUBLIC_PAYFAST_MERCHANT_ID || "31799131",
  merchantKey: process.env.PAYFAST_MERCHANT_KEY || "bvrwfmpv55cnp",
  processUrl: "https://www.payfast.co.za/eng/process", // Kept for legacy redirect if needed
  validateUrl: "https://www.payfast.co.za/eng/query/validate",
  onsiteProcessUrl: "https://www.payfast.co.za/onsite/process", // Switched to production

  // The base URL of your deployed application
  appBaseUrl: process.env.NEXT_PUBLIC_APP_BASE_URL || "https://sitesafety.services",

  // Whitelisted IP ranges for ITN notifications
  ipWhitelist: [
    "197.97.145.144/28",
    "41.74.179.192/27",
    "102.216.36.0/28",
    "102.216.36.128/28",
    "144.126.193.139/32",
  ],
};
