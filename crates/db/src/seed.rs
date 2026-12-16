use super::*;

#[derive(Debug)]
pub(crate) enum Seed {
  CourseAverages(Vec<CourseAverage>),
  Courses(Vec<Course>),
  Reviews(Vec<Review>),
}

impl Seed {
  pub(crate) fn read(path: &Path) -> Result<Self> {
    let bytes = fs::read(path)?;

    serde_json::from_slice(&bytes)
      .map(Self::CourseAverages)
      .or_else(|_| serde_json::from_slice(&bytes).map(Self::Courses))
      .or_else(|_| serde_json::from_slice(&bytes).map(Self::Reviews))
      .map_err(|_| Error::InvalidSeed(path.to_path_buf()))
  }
}
