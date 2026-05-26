import { useState, useEffect, useCallback } from 'react';
import { vehicleService } from '../services/vehicleService';

export function useVehicles(initialFilters = {}) {
  const [vehicles, setVehicles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [filters, setFilters] = useState(initialFilters);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await vehicleService.getAll(filters);
      setVehicles(data);
    } catch (err) {
      setError(err.message || 'Failed to load vehicles');
    } finally {
      setLoading(false);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(filters)]); // intentional: deep compare filters

  useEffect(() => { load(); }, [load]);

  return { vehicles, loading, error, filters, setFilters, reload: load };
}

export function useVehicle(id) {
  const [vehicle, setVehicle] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!id) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoading(true);
    vehicleService.getById(id)
      .then(v => { setVehicle(v); setError(null); })
      .catch(err => setError(err.message || 'Vehicle not found'))
      .finally(() => setLoading(false));
  }, [id]);

  return { vehicle, loading, error };
}
