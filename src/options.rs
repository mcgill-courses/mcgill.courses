use super::*;

#[derive(Parser)]
#[command(args_conflicts_with_subcommands = true)]
pub(crate) struct Options {
  #[command(subcommand)]
  command: Option<Command>,
  #[clap(long, global = true, default_value = "admin", help = "Database name")]
  db_name: String,
  #[command(flatten)]
  server: Server,
}

#[derive(Subcommand)]
enum Command {
  Seed {
    #[clap(long, default_value = "seed")]
    source: PathBuf,
    #[clap(long, help = "Seed latest courses only")]
    latest_courses: bool,
    #[clap(long, help = "Enable multithreaded seeding")]
    multithreaded: bool,
    #[clap(long, help = "Skip course seeding")]
    skip_courses: bool,
    #[clap(long, help = "Skip review seeding")]
    skip_reviews: bool,
  },
}

impl Options {
  pub(crate) async fn run(self) -> Result {
    let db = Db::connect(&self.db_name).await?;

    match self.command {
      None => self.server.run(db).await,
      Some(Command::Seed {
        source,
        latest_courses,
        multithreaded,
        skip_courses,
        skip_reviews,
      }) => {
        db.initialize(InitializeOptions {
          latest_courses,
          multithreaded,
          skip_courses,
          skip_reviews,
          source,
        })
        .await?;

        Ok(())
      }
    }
  }
}

#[cfg(test)]
mod tests {
  use super::*;

  #[tokio::test]
  async fn seed_command_waits_for_the_import_and_propagates_errors() {
    let name = format!("mcgill-courses-test-{}", Uuid::new_v4());

    let seed = |source: &str| {
      Options::try_parse_from([
        "server",
        "seed",
        "--db-name",
        &name,
        "--source",
        source,
        "--latest-courses",
        "--skip-reviews",
      ])
      .unwrap()
      .run()
    };

    assert_eq!(
      seed("package.json").await.unwrap_err().to_string(),
      "invalid seed file: package.json"
    );

    seed("crates/db/test-seeds/mini.json").await.unwrap();

    let db = Db::connect(&name).await.unwrap();

    assert_eq!(db.course_count().await.unwrap(), 3);
  }
}
