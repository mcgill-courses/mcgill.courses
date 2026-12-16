use super::*;

#[derive(Debug, Parser)]
pub(crate) struct Arguments {
  #[command(flatten)]
  options: Options,
  #[command(subcommand)]
  subcommand: Subcommand,
}

impl Arguments {
  pub(crate) async fn run(self) -> Result {
    self.subcommand.run(self.options).await
  }
}

#[cfg(test)]
mod tests {
  use super::*;

  #[tokio::test]
  async fn seed_command_waits_for_the_import_and_propagates_errors() {
    let name = format!("mcgill-courses-test-{}", Uuid::new_v4());

    let seed = |source: &str| {
      Arguments::try_parse_from([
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
