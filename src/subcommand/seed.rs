use super::*;

#[derive(Args, Debug)]
pub(crate) struct Seed {
  #[arg(long, help = "Seed latest courses only")]
  latest_courses: bool,
  #[arg(long, help = "Enable multithreaded seeding")]
  multithreaded: bool,
  #[arg(long, help = "Skip course seeding")]
  skip_courses: bool,
  #[arg(long, help = "Skip review seeding")]
  skip_reviews: bool,
  #[arg(long, default_value = "seed", help = "Path to seed from")]
  source: PathBuf,
}

impl Seed {
  pub(crate) async fn run(self, options: Options) -> Result {
    let db = Db::connect(&options.db_name).await?;

    db.initialize(InitializeOptions {
      latest_courses: self.latest_courses,
      multithreaded: self.multithreaded,
      skip_courses: self.skip_courses,
      skip_reviews: self.skip_reviews,
      source: self.source,
    })
    .await?;

    Ok(())
  }
}
