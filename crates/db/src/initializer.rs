use super::*;

#[derive(Debug)]
pub(crate) struct Initializer {
  db: Db,
  options: InitializeOptions,
}

impl Initializer {
  const COURSE_COLLECTION: &'static str = "courses";
  const INSTRUCTOR_COLLECTION: &'static str = "instructors";

  pub(crate) fn new(db: Db, options: InitializeOptions) -> Self {
    Self { db, options }
  }

  pub(crate) fn sources(&self) -> Result<Vec<(PathBuf, String)>> {
    let source = &self.options.source;

    if source.is_file() {
      return Ok(vec![(source.clone(), fs::read_to_string(source)?)]);
    }

    fs::read_dir(source)?
      .map(|entry| entry.map(|entry| entry.path()))
      .collect::<std::io::Result<Vec<_>>>()?
      .into_iter()
      .sorted()
      .map(|path| {
        let content = fs::read_to_string(&path)?;
        Ok((path, content))
      })
      .collect()
  }

  pub(crate) fn hash(&self, sources: &[(PathBuf, String)]) -> bson::Binary {
    let mut hash = Sha256::new();

    hash.update([
      u8::from(self.options.latest_courses),
      u8::from(self.options.skip_courses),
      u8::from(self.options.skip_reviews),
    ]);

    for (path, content) in sources {
      let name = path.file_name().unwrap_or_default();

      hash.update(Sha256::digest(name.as_encoded_bytes()));
      hash.update(Sha256::digest(content.as_bytes()));
    }

    bson::Binary {
      subtype: bson::spec::BinarySubtype::Generic,
      bytes: hash.finalize().to_vec(),
    }
  }

  pub(crate) async fn run(&self, sources: Vec<(PathBuf, String)>) -> Result {
    self.index().await?;

    self.seed(sources).await
  }

  async fn index(&self) -> Result {
    info!("Building course index...");

    self
      .db
      .create_index::<Course>(
        "courses_text_search",
        Self::COURSE_COLLECTION,
        doc! {
          "subject": "text",
          "code": "text",
          "_id": "text",
          "title": "text",
          "idNgrams": "text",
          "titleNgrams": "text",
        },
        doc! {
          "subject": 10,
          "code": 10,
          "_id": 10,
          "title": 8,
          "idNgrams": 4,
          "titleNgrams": 2,
        },
      )
      .await?;

    info!("Building instructor index...");

    self
      .db
      .create_index::<Instructor>(
        "instructors_text_search",
        Self::INSTRUCTOR_COLLECTION,
        doc! { "name": "text", "nameNgrams": "text" },
        doc! { "name": 10, "nameNgrams": 4 },
      )
      .await?;

    info!("All indices complete.");

    Ok(())
  }

  async fn populate<
    Item: Clone + Send,
    Fut: Future<Output = Result> + Send + 'static,
    F: Fn(Db, Item) -> Fut,
  >(
    &self,
    items: Vec<Item>,
    runner: F,
  ) -> Result {
    let tasks =
      self
        .options
        .multithreaded
        .then_some(items.clone().into_iter().map(|item| {
          let db = self.db.clone();
          tokio::task::spawn(runner(db, item))
        }));

    if let Some(tasks) = tasks {
      join_all(tasks)
        .await
        .into_iter()
        .try_for_each(|result| result?)?;
    } else {
      for item in items {
        runner(self.db.clone(), item).await?;
      }
    }

    Ok(())
  }

  async fn seed(&self, sources: Vec<(PathBuf, String)>) -> Result {
    info!("Seeding the database...");

    let mut seeds = sources
      .into_iter()
      .map(|(path, content)| Seed::from_content(path, content))
      .collect::<Vec<_>>();

    if self.options.latest_courses {
      let courses = seeds
        .clone()
        .into_iter()
        .filter(|seed| matches!(seed, Seed::Courses(_)))
        .collect::<Vec<Seed>>();

      seeds.retain(|seed| !matches!(seed, Seed::Courses(_)));

      if let Some(last) = courses.last() {
        seeds.insert(0, last.clone());
      }
    }

    for seed in seeds {
      match seed {
        Seed::CourseAverages((path, course_averages)) => {
          info!("Seeding course averages from {}...", path.display());

          let runner = |db: Db, item: CourseAverage| async move {
            db.add_course_average(item).await?;
            Ok(())
          };

          self.populate(course_averages, runner).await?;
        }
        Seed::Courses((path, courses)) if !self.options.skip_courses => {
          info!("Seeding courses from {}...", path.display());

          let runner = |db: Db, item: Course| async move {
            db.add_course(item.clone()).await?;

            for instructor in item.instructors {
              db.add_instructor(instructor).await?;
            }

            Ok(())
          };

          self.populate(courses, runner).await?;
        }
        Seed::Reviews((path, reviews)) if !self.options.skip_reviews => {
          info!("Seeding reviews from {}...", path.display());

          let runner = |db: Db, item: Review| async move {
            match db.add_review(item).await {
              Ok(()) | Err(Error::ReviewAlreadyExists) => Ok(()),
              Err(error) => Err(error),
            }
          };

          self.populate(reviews, runner).await?;
        }
        Seed::Unknown(path)
          if path.extension().is_some_and(|ext| ext == "json") =>
        {
          return Err(Error::InvalidSeed(path));
        }
        Seed::Unknown(path) => {
          warn!(
            "Unknown seed type encountered from {}, continuing...",
            path.display()
          );
        }
        _ => continue,
      }
    }

    info!("Seeding complete.");

    Ok(())
  }
}
