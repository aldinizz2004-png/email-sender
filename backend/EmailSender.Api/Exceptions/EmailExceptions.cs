namespace EmailSender.Api.Exceptions;

public sealed class EmailConfigurationException(string message) : Exception(message);

public sealed class EmailDeliveryException(string message, Exception? innerException = null)
    : Exception(message, innerException);
