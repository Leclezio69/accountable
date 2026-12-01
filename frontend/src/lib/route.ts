import { useParams } from 'react-router';

/** The record id in the page address, or null when it isn't a whole number. */
export function useRecordId(): number | null {
  const { id } = useParams();
  const number = Number(id);
  return Number.isInteger(number) && number > 0 ? number : null;
}
