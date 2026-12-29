import type { Earnings, Period } from '../../shared/earnings'
import { load } from '../api'

export const getEarnings = (period: Period, date: string, signal?: AbortSignal) =>
  load<Earnings>(`/earnings?period=${period}&date=${date}`, signal)
