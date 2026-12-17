const { ValidationError } = require('../shared/errors');

// Usage: validateRequest({ body: schema, query: schema, params: schema })
function validateRequest(schemas = {}) {
    return (req, _res, next) => {
        try {
            if (schemas.body) {
                const result = schemas.body.safeParse(req.body);
                if (!result.success) {
                    return next(new ValidationError('Invalid request body', result.error.issues));
                }
                req.body = result.data;
            }
            if (schemas.query) {
                const result = schemas.query.safeParse(req.query);
                if (!result.success) {
                    return next(new ValidationError('Invalid query', result.error.issues));
                }
                req.validatedQuery = result.data;
            }
            if (schemas.params) {
                const result = schemas.params.safeParse(req.params);
                if (!result.success) {
                    return next(new ValidationError('Invalid params', result.error.issues));
                }
                req.validatedParams = result.data;
            }
            next();
        } catch (err) {
            next(err);
        }
    };
}

module.exports = validateRequest;