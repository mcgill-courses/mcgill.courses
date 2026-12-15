use {
  bson::Bson,
  chrono::{Datelike, TimeZone, Utc},
  futures::Future,
  futures::{TryStreamExt, future::join_all},
  itertools::Itertools,
  model::{
    Course, CourseAverage, CourseFilter, CourseSortType, InitializeOptions,
    Instructor, Interaction, InteractionKind, Notification, Review,
    ReviewFilter, SearchResults, Subscription,
  },
  mongodb::{
    Client, Cursor, Database, IndexModel,
    bson::{Document, doc},
    options::{ClientOptions, IndexOptions},
    results::{CreateIndexResult, DeleteResult, InsertOneResult, UpdateResult},
  },
  serde::{Deserialize, Serialize, de::DeserializeOwned},
  serde_json::{Deserializer, Value},
  std::{
    collections::HashSet,
    env, fs,
    fs::File,
    io::{BufRead, BufReader},
    num::TryFromIntError,
    path::{Path, PathBuf},
    sync::LazyLock,
  },
  tokio::task::JoinError,
  tracing::{info, warn},
  {seed::Seed, str_ext::StrExt, utils::*},
};

#[cfg(test)]
use {
  include_dir::{Dir, include_dir},
  model::DateTime,
  std::sync::atomic::{AtomicUsize, Ordering},
  tempfile::TempDir,
};

pub type Result<T = ()> = std::result::Result<T, Error>;

mod db;
mod error;
mod initializer;
mod seed;
mod str_ext;
mod utils;

pub use crate::{db::Db, error::Error, initializer::Initializer};
