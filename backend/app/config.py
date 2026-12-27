from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    postgres_user: str
    postgres_password: str
    postgres_db: str
    postgres_host: str = "postgres"  # matches ContainerName in postgres.container quadlet
    postgres_port: int = 5432
    cors_origins: list[str] = ["http://localhost:5173"]
    pdf_storage_dir: str = "/app/data/pdfs"
    contact_recipient_email: str = "joshmromley@gmail.com"
    ses_region: str = "us-east-1"
    anthropic_api_key: str = ""
    chat_rate_limit_per_hour: int = 10
    contact_rate_limit_per_hour: int = 3
    contact_global_limit_per_day: int = 50
    admin_token: str = ""  # required for uploads; empty disables them entirely

    @property
    def database_url(self) -> str:
        return (
            f"postgresql+psycopg://{self.postgres_user}:{self.postgres_password}"
            f"@{self.postgres_host}:{self.postgres_port}/{self.postgres_db}"
        )


settings = Settings()
