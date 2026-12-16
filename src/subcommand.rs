use {super::*, seed::Seed};

mod seed;

#[derive(Debug, Parser)]
pub(crate) enum Subcommand {
  #[command(about = "Seed the database")]
  Seed(Seed),
  #[command(about = "Run the server")]
  Serve(Server),
}

impl Subcommand {
  pub(crate) async fn run(self, options: Options) -> Result {
    match self {
      Self::Seed(seed) => seed.run(options).await,
      Self::Serve(server) => server.run(options).await,
    }
  }
}
