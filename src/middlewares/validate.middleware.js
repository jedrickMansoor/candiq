function validate(schema, source = 'body') {
  return (req, res, next) => {
    const input = source === 'query' ? req.query : req.body ?? {};
    const result = schema.safeParse(input);

    if (!result.success) {
      return res.status(400).json({
        message: 'Validation failed',
        errors: result.error.issues.map((issue) => ({
          field: issue.path.join('.'),
          message: issue.message,
        })),
      });
    }

    if (source === 'query') {
      res.locals.validatedQuery = result.data;
    } else {
      req.body = result.data;
    }

    next();
  };
}

export default validate;
