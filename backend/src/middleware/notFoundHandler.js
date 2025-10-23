import { NotFoundError } from './errorHandler.js';

export const notFoundHandler = (req, res, next) => {
  const error = new NotFoundError(`Route ${req.method} ${req.path}`);
  next(error);
};

export default notFoundHandler;