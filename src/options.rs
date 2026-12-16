use super::*;

#[derive(Args, Debug)]
pub(crate) struct Options {
  #[arg(long, global = true, default_value = "admin", help = "Database name")]
  pub(crate) db_name: String,
}
