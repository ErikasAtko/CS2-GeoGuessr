import { useState } from 'react'
import type { MatchPhase } from './useMatch'
import type { LobbyMemberDto } from './types'

/**
 * The members whose places give the players their colours: the lobby's own while waiting in it, and the list as it
 * was when the match started from then on. Once the match is over players may leave the lobby, and the others keep
 * the colours they had in the match.
 */
export function useMatchMembers(phase: MatchPhase, lobby: { members: LobbyMemberDto[] } | null) {
  const [matchMembers, setMatchMembers] = useState<LobbyMemberDto[]>([])
  const followsLobby = phase === 'lobby' || matchMembers.length === 0
  if (followsLobby && lobby && lobby.members !== matchMembers) setMatchMembers(lobby.members)
  return matchMembers
}
