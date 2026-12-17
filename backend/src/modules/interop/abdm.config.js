
// ABDM sandbox/production config. Set env vars when going live.
// Without credentials, the module runs in stub mode (returns simulated responses).

const config = {
    enabled: process.env.ABDM_ENABLED === 'true',
    env: process.env.ABDM_ENV || 'sandbox',  // 'sandbox' | 'production'
    baseUrl: process.env.ABDM_BASE_URL || 'https://sandbox.abdm.gov.in/api',
    clientId: process.env.ABDM_CLIENT_ID,
    clientSecret: process.env.ABDM_CLIENT_SECRET,
    hipId: process.env.ABDM_HIP_ID,         // Health Information Provider ID
    hiuId: process.env.ABDM_HIU_ID,         // Health Information User ID
};

module.exports = config;