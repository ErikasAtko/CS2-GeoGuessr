namespace CS2_GEO.Endpoints;

public static class EndpointResults
{
    // Not Results.Forbid(): that answers with an empty 403, and the client should see why it was refused.
    public static IResult Forbidden(string message) => Results.Json(message, statusCode: StatusCodes.Status403Forbidden);
}
