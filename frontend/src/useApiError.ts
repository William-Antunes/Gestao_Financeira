import { useCallback, useState } from 'react';
import { ApiError, UnauthorizedError } from './api.js';

// Toda tela trata erro igual: 401 volta ao login; o resto vira um aviso.
export function useApiError(onUnauthorized: () => void) {
  const [erro, setErro] = useState('');
  const falhar = useCallback((error: unknown) => {
    if (error instanceof UnauthorizedError) return onUnauthorized();
    const daApi = error instanceof ApiError && !error.message.startsWith('A API respondeu');
    setErro(daApi ? error.message : 'Não foi possível concluir. Confira a conexão e tente de novo.');
  }, [onUnauthorized]);
  return { erro, setErro, falhar };
}
