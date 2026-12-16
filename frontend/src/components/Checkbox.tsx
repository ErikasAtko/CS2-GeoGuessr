export type CheckboxState = 'checked' | 'partial' | 'empty'

interface Props {
  state: CheckboxState
}

const MARKS: Record<CheckboxState, string | null> = {
  checked: 'M2.5 6.2l2.3 2.3 4.7-4.9',
  partial: 'M3 6h6',
  empty: null,
}

export default function Checkbox({ state }: Props) {
  const mark = MARKS[state]
  return (
    <span className={`checkbox checkbox-${state}`} aria-hidden="true">
      {mark && (
        <svg viewBox="0 0 12 12">
          <path d={mark} />
        </svg>
      )}
    </span>
  )
}
