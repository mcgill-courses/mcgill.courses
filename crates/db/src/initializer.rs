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

  pub(crate) async fn run(&self) -> Result {
    self.index().await?;
    self.seed().await?;
    Ok(())
  }

  fn collect(&self) -> Result<Vec<(PathBuf, Seed)>> {
    let paths = if self.options.source.is_file() {
      vec![self.options.source.clone()]
    } else {
      fs::read_dir(&self.options.source)?
        .map(|entry| entry.map(|entry| entry.path()))
        .collect::<std::io::Result<Vec<_>>>()?
    };

    let mut seeds = Vec::new();

    for path in paths.into_iter().sorted() {
      let seed = Seed::read(&path)?;

      match seed {
        Seed::Courses(_) if self.options.skip_courses => continue,
        Seed::Reviews(_) if self.options.skip_reviews => continue,
        Seed::Courses(_) if self.options.latest_courses => {
          seeds.retain(|(_, seed)| !matches!(seed, Seed::Courses(_)));
          seeds.insert(0, (path, seed));
        }
        _ => seeds.push((path, seed)),
      }
    }

    Ok(seeds)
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
    Item: Send,
    Fut: Future<Output = Result> + Send + 'static,
    F: Fn(Db, Item) -> Fut,
  >(
    &self,
    items: Vec<Item>,
    runner: F,
  ) -> Result {
    if self.options.multithreaded {
      let tasks = items
        .into_iter()
        .map(|item| tokio::task::spawn(runner(self.db.clone(), item)));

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

  async fn seed(&self) -> Result {
    info!("Seeding the database...");

    for (path, seed) in self.collect()? {
      match seed {
        Seed::CourseAverages(course_averages) => {
          info!("Seeding course averages from {}...", path.display());

          let runner = |db: Db, item: CourseAverage| async move {
            db.add_course_average(item).await?;
            Ok(())
          };

          self.populate(course_averages, runner).await?;
        }
        Seed::Courses(courses) => {
          info!("Seeding courses from {}...", path.display());

          let runner = |db: Db, item: Course| async move {
            let instructors = item.instructors.clone();

            db.add_course(item).await?;

            for instructor in instructors {
              db.add_instructor(instructor).await?;
            }

            Ok(())
          };

          self.populate(courses, runner).await?;
        }
        Seed::Reviews(reviews) => {
          info!("Seeding reviews from {}...", path.display());

          let runner = |db: Db, item: Review| async move {
            match db.add_review(item).await {
              Ok(()) | Err(Error::ReviewAlreadyExists) => Ok(()),
              Err(error) => Err(error),
            }
          };

          self.populate(reviews, runner).await?;
        }
      }
    }

    info!("Seeding complete.");

    Ok(())
  }
}
