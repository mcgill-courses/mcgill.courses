use {super::*, seed::Seed, serve::Serve};

mod seed;
mod serve;

#[derive(Debug, Parser)]
pub(crate) enum Subcommand {
  #[command(about = "Seed the database")]
  Seed(Seed),
  #[command(about = "Run the server")]
  Serve(Serve),
}

impl Subcommand {
  pub(crate) async fn run(self, options: Options) -> Result {
    match self {
      Self::Seed(seed) => seed.run(options).await,
      Self::Serve(serve) => serve.run(options).await,
    }
  }
}
