use super::*;

#[derive(Debug)]
pub struct Initializer {
  db: Db,
  multithreaded: bool,
  seeds: Vec<Seed>,
}

impl Initializer {
  const COURSE_COLLECTION: &'static str = "courses";
  const INSTRUCTOR_COLLECTION: &'static str = "instructors";

  pub(crate) fn new(db: Db, options: InitializeOptions) -> Result<Self> {
    Ok(Self {
      db,
      multithreaded: options.multithreaded,
      seeds: Seed::collect(&options)?,
    })
  }

  pub fn paths(&self) -> impl Iterator<Item = &Path> {
    self.seeds.iter().map(|seed| match seed {
      Seed::CourseAverages(path)
      | Seed::Courses(path)
      | Seed::Reviews(path) => path.as_path(),
    })
  }

  pub async fn run(&self) -> Result {
    self.index().await?;

    self.seed().await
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
    Item: DeserializeOwned + Send,
    Fut: Future<Output = Result> + Send + 'static,
    F: Fn(Db, Item) -> Fut,
  >(
    &self,
    path: &Path,
    runner: F,
  ) -> Result {
    let reader = BufReader::new(File::open(path)?);

    let items = serde_json::from_reader::<_, Vec<Item>>(reader)?;

    if self.multithreaded {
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

    for seed in &self.seeds {
      match seed {
        Seed::CourseAverages(path) => {
          info!("Seeding course averages from {}...", path.display());

          let runner = |db: Db, average| async move {
            db.add_course_average(average).await
          };

          self.populate(path, runner).await?;
        }
        Seed::Courses(path) => {
          info!("Seeding courses from {}...", path.display());

          let runner = |db: Db, course: Course| async move {
            let instructors = course.instructors.clone();

            db.add_course(course).await?;

            for instructor in instructors {
              db.add_instructor(instructor).await?;
            }

            Ok(())
          };

          self.populate(path, runner).await?;
        }
        Seed::Reviews(path) => {
          info!("Seeding reviews from {}...", path.display());

          let runner = |db: Db, review| async move {
            match db.add_review(review).await {
              Ok(()) | Err(Error::ReviewAlreadyExists) => Ok(()),
              Err(error) => Err(error),
            }
          };

          self.populate(path, runner).await?;
        }
      }
    }

    info!("Seeding complete.");

    Ok(())
  }
}
