import type { Instrumentation } from 'next';

export const onRequestError: Instrumentation.onRequestError = async (error, request) => {
  const { logger } = await import('@/lib/observability/logger');
  logger.error(error, { path: request.path });
};
