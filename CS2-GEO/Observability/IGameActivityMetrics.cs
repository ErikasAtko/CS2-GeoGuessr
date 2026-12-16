namespace CS2_GEO.Observability;

public enum GameMode
{
    Singleplayer,
    Multiplayer,
}

/// <summary>Records what players do, for the dashboard: the services call it once the thing has happened.</summary>
public interface IGameActivityMetrics
{
    /// <summary>A singleplayer game was handed out, or a multiplayer match started (once, however many players it has).</summary>
    void GameStarted(GameMode mode);

    /// <summary>One player's guess was scored.</summary>
    void GuessScored(GameMode mode, int score);
}
