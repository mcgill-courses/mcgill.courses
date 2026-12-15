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

    for path in seed_paths(&self.options)? {
      match Seed::read(&path)? {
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
        Seed::Unknown => {
          warn!(
            "Unknown seed type encountered from {}, continuing...",
            path.display()
          );
        }
      }
    }

    info!("Seeding complete.");

    Ok(())
  }
}
