using EmailSender.Api.Exceptions;
using EmailSender.Api.Models;
using EmailSender.Api.Services;
using Microsoft.AspNetCore.Mvc;

namespace EmailSender.Api.Controllers;

[ApiController]
[Route("api/emails")]
public sealed class EmailsController(
    IEmailSenderService emailSender,
    ILogger<EmailsController> logger) : ControllerBase
{
    [HttpPost("send")]
    [ProducesResponseType(typeof(SendEmailResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ValidationProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status502BadGateway)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status503ServiceUnavailable)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status500InternalServerError)]
    public async Task<IActionResult> Send([FromBody] SendEmailRequest request, CancellationToken cancellationToken)
    {
        try
        {
            await emailSender.SendAsync(request.To!, request.Subject!, request.Body!, cancellationToken);
            return Ok(new SendEmailResponse(true, $"Email sent to {request.To}."));
        }
        catch (EmailConfigurationException)
        {
            return Problem(
                statusCode: StatusCodes.Status503ServiceUnavailable,
                title: "Email service unavailable",
                detail: "The email service is not configured on the server.");
        }
        catch (EmailDeliveryException ex)
        {
            return Problem(
                statusCode: StatusCodes.Status502BadGateway,
                title: "Email delivery failed",
                detail: ex.Message);
        }
        catch (OperationCanceledException)
        {
            throw;
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "Unexpected error while sending an email.");
            return Problem(
                statusCode: StatusCodes.Status500InternalServerError,
                title: "Unexpected server error",
                detail: "Something went wrong on the server. Please try again.");
        }
    }
}
