// src/config/swagger.js
const swaggerJsdoc = require('swagger-jsdoc');
const config = require('./env');

const options = {
    definition: {
        openapi: '3.0.0',
        info: {
            title: 'HospitalOS API',
            version: '1.0.0',
            description: 'AI-powered Multi-Tenant Hospital Management System — REST API',
        },
        servers: [
            { url: `http://localhost:${config.port}${config.apiPrefix}` },
        ],
        components: {
            securitySchemes: {
                bearerAuth: {
                    type: 'http',
                    scheme: 'bearer',
                    bearerFormat: 'JWT',
                },
            },
        },
        security: [{ bearerAuth: [] }],
        tags: [
            { name: 'Auth' },
            { name: 'Users' },
            { name: 'Departments' },
            { name: 'Patients' },
            { name: 'Appointments' },
            { name: 'Prescriptions' },
            { name: 'Laboratory' },
            { name: 'Radiology' },
            { name: 'Pharmacy' },
            { name: 'Billing' },
            { name: 'Insurance' },
            { name: 'Wards' },
            { name: 'Admissions' },
            { name: 'Nursing' },
            { name: 'OPD' },
            { name: 'Emergency' },
            { name: 'Encounters' },
            { name: 'HR' },
            { name: 'Inventory' },
            { name: 'Notifications' },
            { name: 'Approvals' },
            { name: 'Analytics' },
            { name: 'Documents' },
            { name: 'Audit' },
        ],
    },
    apis: ['./src/routes/*.js', './src/modules/**/*.routes.js'],
};

module.exports = swaggerJsdoc(options);