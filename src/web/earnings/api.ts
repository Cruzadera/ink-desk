import type { Earnings, Period, YearEarnings } from '../../shared/earnings'
import { load } from '../api'

export const getEarnings = (period: Period, date: string, signal?: AbortSignal) =>
  load<Earnings>(`/earnings?period=${period}&date=${date}`, signal)

export const getYearEarnings = (date: string, signal?: AbortSignal) =>
  load<YearEarnings>(`/earnings?period=year&date=${date}`, signal)
