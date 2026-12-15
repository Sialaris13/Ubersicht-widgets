#!/usr/bin/perl
use strict;use warnings;use FindBin;use lib "$FindBin::Bin/lib";
use Monitor qw(run_command parse_speed);use JSON::PP;use Time::HiRes qw(time);use Fcntl qw(:flock);
sub main {
    # Lock the source inode read-only: prevents duplicate tests across monitors,
    # needs no writable cache, and releases automatically if the runner dies.
    open my $lock,'<',__FILE__ or die "Cannot open speed-test lock\n";
    if (!flock($lock,LOCK_EX|LOCK_NB)) {print encode_json({ok=>JSON::PP::false,error=>'A speed test is already running',completedTime=>time});return;}
    my $started=time;
    my $r=run_command(70,'/usr/bin/networkQuality','-c','-M','45');
    my $d=parse_speed($r->{output},$r->{exit});
    $d->{startedTime}=$started;$d->{completedTime}=time;$d->{version}='0.1.0';
    print encode_json($d);
}
main() unless caller;1;
