/*
 * Everything of the secret room, loaded on its own once day 3 is unlocked.
 * Its files are served from assets/day3/, which nginx keeps closed until day 3 (see deploy/day3-gate.conf).
 */
import { useEffect, useState } from 'react';
import { KonamiTrail, SecretRoom, useKonami } from './SecretRoom';

interface Props {
  /** False while something else has the screen (a day panel, an opening). */
  active: boolean;
  still: boolean;
  onOpenChange(open: boolean): void;
  /** Something happened in the secret room (see collection secret items). */
  onEvent(event: string): void;
}

export default function SecretLayer({ active, still, onOpenChange, onEvent }: Props) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    onOpenChange(open);
    return () => onOpenChange(false);
  }, [open, onOpenChange]);
  // The 'terminal' event is sent by the room once its boot sequence has finished (see SecretRoom).
  const { progress, wave } = useKonami(active && !open, () => setOpen(true));
  return (
    <>
      <KonamiTrail progress={progress} wave={wave} still={still} />
      {open && <SecretRoom still={still} onClose={() => setOpen(false)} onEvent={onEvent} />}
    </>
  );
}
