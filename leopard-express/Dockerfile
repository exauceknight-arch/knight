FROM php:8.3-cli
WORKDIR /app
COPY . .
ENV PHP_CLI_SERVER_WORKERS=4
CMD ["sh", "-c", "php bin/demo.php && exec php -S 0.0.0.0:${PORT:-10000} -t public"]
