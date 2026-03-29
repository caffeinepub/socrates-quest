import Text "mo:core/Text";
import Nat "mo:core/Nat";
import Order "mo:core/Order";
import Map "mo:core/Map";
import Iter "mo:core/Iter";
import Array "mo:core/Array";

actor {
  type HighScore = {
    playerName : Text;
    score : Nat;
  };

  module HighScore {
    public func compare(highScore1 : HighScore, highScore2 : HighScore) : Order.Order {
      Nat.compare(highScore2.score, highScore1.score);
    };
  };

  let highScores = Map.empty<Text, HighScore>();

  public shared ({ caller }) func submitScore(playerName : Text, score : Nat) : async () {
    let highScore : HighScore = {
      playerName;
      score;
    };
    highScores.add(playerName, highScore);
  };

  public query func getTopScores() : async [HighScore] {
    highScores.values().toArray().sort().sliceToArray(0, 10);
  };
};
