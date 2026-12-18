import { useApi } from '../../hooks/useApi';
import prospectService from '../../services/prospects';

export function useAbmHome() {
  return useApi(() => prospectService.home(), []);
}

export function useHandedOff() {
  return useApi(() => prospectService.handedOff(), []);
}
