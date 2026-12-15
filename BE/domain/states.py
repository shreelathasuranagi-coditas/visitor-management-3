"""The eight-state enum and its groupings (T-3.1).

Defined once; every module imports these rather than re-deriving them.
"""

from enum import StrEnum


class VisitState(StrEnum):
    EXPECTED = "EXPECTED"
    CHECKED_IN = "CHECKED_IN"
    EXTENDED = "EXTENDED"
    OVERDUE = "OVERDUE"
    OVERSTAY = "OVERSTAY"
    CHECKED_OUT = "CHECKED_OUT"
    NO_SHOW = "NO_SHOW"
    CANCELLED = "CANCELLED"


# The Inside group of the security dashboard (FR-2.1).
ON_PREMISES_STATES: frozenset[VisitState] = frozenset(
    {
        VisitState.CHECKED_IN,
        VisitState.OVERDUE,
        VisitState.EXTENDED,
        VisitState.OVERSTAY,
    }
)

# Terminal for every role, including Admin (§4.2 rules).
TERMINAL_STATES: frozenset[VisitState] = frozenset(
    {
        VisitState.CHECKED_OUT,
        VisitState.CANCELLED,
        VisitState.NO_SHOW,
    }
)


def is_on_premises(state: VisitState) -> bool:
    return state in ON_PREMISES_STATES


def is_terminal(state: VisitState) -> bool:
    return state in TERMINAL_STATES
