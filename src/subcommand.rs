use super::*;

#[derive(Debug, Parser)]
pub(crate) enum Subcommand {
  #[command(about = "Seed the database")]
  Seed(Seeder),
  #[command(about = "Run the server")]
  Serve(Server),
}

impl Subcommand {
  pub(crate) async fn run(self, options: Options) -> Result {
    let db = Db::connect(&options.db_name).await?;

    match self {
      Self::Seed(seeder) => seeder.run(db).await,
      Self::Serve(server) => server.run(db).await,
    }
  }
}
