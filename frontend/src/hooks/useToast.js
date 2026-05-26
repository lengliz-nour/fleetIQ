import { useState, useCallback } from 'react';

let _id = 0;

/**
 * useToast — hook simple pour afficher des notifications
 * Usage:
 *   const { toasts, toast, removeToast } = useToast();
 *   toast.success('Réservation confirmée !');
 *   toast.error('Une erreur est survenue.');
 *   toast.info('Chargement en cours...');
 */
export function useToast() {
  const [toasts, setToasts] = useState([]);

  const addToast = useCallback((message, type = 'info') => {
    const id = ++_id;
    setToasts(prev => [...prev, { id, message, type }]);
    return id;
  }, []);

  const removeToast = useCallback((id) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  }, []);

  const toast = {
    success: (msg) => addToast(msg, 'success'),
    error:   (msg) => addToast(msg, 'error'),
    info:    (msg) => addToast(msg, 'info'),
  };

  return { toasts, toast, removeToast };
}
