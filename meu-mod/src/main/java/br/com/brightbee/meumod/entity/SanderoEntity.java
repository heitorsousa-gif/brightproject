package br.com.brightbee.meumod.entity;

import java.util.ArrayList;
import java.util.List;

import br.com.brightbee.meumod.ModItems;

import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.util.Mth;
import net.minecraft.world.InteractionHand;
import net.minecraft.world.InteractionResult;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.EntityDimensions;
import net.minecraft.world.entity.EntitySelector;
import net.minecraft.world.entity.EntityType;
import net.minecraft.world.entity.InterpolationHandler;
import net.minecraft.world.entity.LinearInterpolationHandler;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.MoverType;
import net.minecraft.world.entity.Pose;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.entity.vehicle.DismountHelper;
import net.minecraft.world.entity.vehicle.VehicleEntity;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.storage.ValueInput;
import net.minecraft.world.level.storage.ValueOutput;
import net.minecraft.world.phys.Vec3;

import org.jspecify.annotations.Nullable;

/**
 * Sandero vermelho dirigível. Quem dirige é o primeiro passageiro (banco da esquerda); cabem 4.
 *
 * W acelera, S freia e dá ré, A/D esterçam (o volante "pega" mais conforme a velocidade),
 * espaço é o freio de mão e shift sai do carro. Sobe degraus de 1 bloco, como meio-fio.
 * Igual ao barco, o carro é movido pelo computador de quem dirige.
 */
public class SanderoEntity extends VehicleEntity {
	private static final float DEG = Mth.DEG_TO_RAD;
	/** 0,75 bloco por tick = 54 km/h. */
	public static final float VELOCIDADE_MAXIMA = 0.75F;
	private static final float VELOCIDADE_RE = 0.2F;
	private static final float ACELERACAO = 0.016F;
	private static final float FREIO = 0.05F;
	private static final float RAIO_RODA = 11F / 32F;
	/** Bancos: {lado (+ = esquerda), frente}, em blocos a partir do centro do carro. */
	private static final double[][] BANCOS = {{0.38, 0.25}, {-0.38, 0.25}, {0.38, -0.8}, {-0.38, -0.8}};
	private static final double ALTURA_BANCO = 0.35;

	private boolean esquerda;
	private boolean direita;
	private boolean frente;
	private boolean tras;
	private boolean freioDeMao;
	private float velocidade;
	private float deltaRotacao;

	// só para a animação (cada cliente calcula pelo movimento que vê)
	private float giroRodas;
	private float giroRodasO;
	private float esterco;
	private float estercoO;

	public SanderoEntity(EntityType<? extends SanderoEntity> type, Level level) {
		super(type, level);
		this.blocksBuilding = true;
	}

	public void setInput(boolean esquerda, boolean direita, boolean frente, boolean tras, boolean freioDeMao) {
		this.esquerda = esquerda;
		this.direita = direita;
		this.frente = frente;
		this.tras = tras;
		this.freioDeMao = freioDeMao;
	}

	/** Velocidade em km/h (positiva para frente, negativa de ré). */
	public float getKmH() {
		return this.velocidade * 20F * 3.6F;
	}

	public float getGiroRodas(float partialTick) {
		return Mth.lerp(partialTick, this.giroRodasO, this.giroRodas);
	}

	public float getEsterco(float partialTick) {
		return Mth.lerp(partialTick, this.estercoO, this.esterco);
	}

	@Override
	public void tick() {
		if (this.getHurtTime() > 0) {
			this.setHurtTime(this.getHurtTime() - 1);
		}
		if (this.getDamage() > 0.0F) {
			this.setDamage(this.getDamage() - 1.0F);
		}
		double xAntes = this.getX();
		double zAntes = this.getZ();
		float rotAntes = this.getYRot();

		super.tick();
		if (this.isLocalInstanceAuthoritative()) {
			if (this.level().isClientSide() && this.getControllingPassenger() instanceof Player) {
				this.dirige();
			} else {
				this.deixaParar();
			}
			float yaw = this.getYRot() * DEG;
			double vy = this.onGround() ? -0.04 : Math.max(this.getDeltaMovement().y - this.getGravity(), -3.0);
			this.setDeltaMovement(-Mth.sin(yaw) * this.velocidade, vy, Mth.cos(yaw) * this.velocidade);
			this.move(MoverType.SELF, this.getDeltaMovement());
			if (this.horizontalCollision) {
				this.velocidade *= 0.4F; // bateu
			}
		} else {
			this.setDeltaMovement(Vec3.ZERO);
			this.deltaRotacao = 0.0F;
		}
		this.applyEffectsFromBlocks();
		this.empurraQuemEstaNaFrente();
		this.animaRodas(xAntes, zAntes, rotAntes);
	}

	private void dirige() {
		if (this.frente) {
			if (this.velocidade < 0.0F) {
				this.velocidade = Math.min(0.0F, this.velocidade + FREIO);
			} else {
				float folga = 1.0F - this.velocidade / VELOCIDADE_MAXIMA;
				this.velocidade = Math.min(VELOCIDADE_MAXIMA, this.velocidade + ACELERACAO * (0.35F + 0.65F * folga));
			}
		} else if (this.tras) {
			if (this.velocidade > 0.0F) {
				this.velocidade = Math.max(0.0F, this.velocidade - FREIO);
			} else {
				this.velocidade = Math.max(-VELOCIDADE_RE, this.velocidade - ACELERACAO * 0.6F);
			}
		} else {
			this.deixaParar();
		}
		if (this.freioDeMao) {
			this.velocidade *= 0.82F;
		}
		if (!this.onGround()) {
			this.velocidade *= 0.995F;
		}
		// volante: sem velocidade o carro não vira; de ré a direção inverte
		float volante = (this.direita ? 1.0F : 0.0F) - (this.esquerda ? 1.0F : 0.0F);
		float pega = Mth.clamp(Math.abs(this.velocidade) / 0.12F, 0.0F, 1.0F);
		float alvo = volante * 4.5F * pega * Math.signum(this.velocidade);
		this.deltaRotacao = Mth.lerp(0.45F, this.deltaRotacao, alvo);
		this.setYRot(this.getYRot() + this.deltaRotacao);
	}

	private void deixaParar() {
		this.velocidade *= 0.96F;
		if (Math.abs(this.velocidade) < 0.004F) {
			this.velocidade = 0.0F;
		}
		this.deltaRotacao *= 0.5F;
	}

	private void empurraQuemEstaNaFrente() {
		List<Entity> perto = this.level().getEntities(this, this.getBoundingBox().inflate(0.2, -0.01, 0.2),
				EntitySelector.pushableBy(this));
		for (Entity entidade : perto) {
			if (!entidade.hasPassenger(this) && !this.hasPassenger(entidade)) {
				entidade.push(this);
			}
		}
	}

	private void animaRodas(double xAntes, double zAntes, float rotAntes) {
		this.giroRodasO = this.giroRodas;
		this.estercoO = this.esterco;
		float yaw = this.getYRot() * DEG;
		double andou = (this.getX() - xAntes) * -Mth.sin(yaw) + (this.getZ() - zAntes) * Mth.cos(yaw);
		this.giroRodas += (float) (andou / RAIO_RODA);
		float virou = Mth.wrapDegrees(this.getYRot() - rotAntes);
		float alvo = Mth.clamp(virou * 0.12F * (andou < -0.001 ? -1.0F : 1.0F), -0.45F, 0.45F);
		if (Math.abs(andou) < 0.001) {
			alvo = this.esterco * 0.9F;
		}
		this.esterco = Mth.lerp(0.4F, this.esterco, alvo);
	}

	// ---------------------------------------------------------------- passageiros

	@Override
	public InteractionResult interact(Player player, InteractionHand hand, Vec3 location) {
		InteractionResult resultado = super.interact(player, hand, location);
		if (resultado != InteractionResult.PASS || player.isSecondaryUseActive()) {
			return resultado;
		}
		if (!this.level().isClientSide()) {
			return player.startRiding(this) ? InteractionResult.SUCCESS : InteractionResult.PASS;
		}
		return InteractionResult.SUCCESS;
	}

	@Override
	protected boolean canAddPassenger(Entity passenger) {
		return this.getPassengers().size() < BANCOS.length;
	}

	@Override
	public @Nullable LivingEntity getControllingPassenger() {
		return this.getFirstPassenger() instanceof Player motorista ? motorista : null;
	}

	@Override
	protected Vec3 getPassengerAttachmentPoint(Entity passenger, EntityDimensions dimensions, float scale) {
		int banco = Math.max(0, this.getPassengers().indexOf(passenger));
		double[] lugar = BANCOS[Math.min(banco, BANCOS.length - 1)];
		return new Vec3(lugar[0], ALTURA_BANCO, lugar[1]).yRot(-this.getYRot() * DEG);
	}

	@Override
	protected void positionRider(Entity passenger, MoveFunction moveFunction) {
		super.positionRider(passenger, moveFunction);
		if (passenger.isLocalInstanceAuthoritative()) {
			passenger.setYRot(passenger.getYRot() + this.deltaRotacao);
			passenger.setYHeadRot(passenger.getYHeadRot() + this.deltaRotacao);
		}
		this.limitaCabeca(passenger);
	}

	@Override
	public void onPassengerTurned(Entity passenger) {
		passenger.yRotO += this.limitaCabeca(passenger);
	}

	/** Quem está sentado olha no máximo 105 graus para os lados, como no barco. */
	private float limitaCabeca(Entity passenger) {
		passenger.setYBodyRot(this.getYRot());
		float delta = Mth.wrapDegrees(passenger.getYRot() - this.getYRot());
		float limitado = Mth.clamp(delta, -105.0F, 105.0F);
		passenger.setYRot(passenger.getYRot() + limitado - delta);
		return limitado - delta;
	}

	@Override
	public Vec3 getDismountLocationForPassenger(LivingEntity passenger) {
		// sai pela porta do próprio banco; se estiver bloqueada, tenta a do outro lado
		int banco = this.getPassengers().indexOf(passenger);
		double lado = banco >= 0 && BANCOS[Math.min(banco, BANCOS.length - 1)][0] < 0 ? -1.0 : 1.0;
		List<Vec3> tentativas = new ArrayList<>();
		for (double l : new double[] {lado, -lado}) {
			tentativas.add(new Vec3(l * 1.6, 0.0, 0.2).yRot(-this.getYRot() * DEG));
		}
		for (Vec3 saida : tentativas) {
			BlockPos pos = BlockPos.containing(this.getX() + saida.x, this.getY() + 0.5, this.getZ() + saida.z);
			for (BlockPos alvo : new BlockPos[] {pos, pos.below()}) {
				double chao = this.level().getBlockFloorHeight(alvo);
				if (DismountHelper.isBlockFloorValid(chao)) {
					Vec3 ponto = new Vec3(this.getX() + saida.x, alvo.getY() + chao, this.getZ() + saida.z);
					if (DismountHelper.canDismountTo(this.level(), ponto, passenger, Pose.STANDING)) {
						return ponto;
					}
				}
			}
		}
		return super.getDismountLocationForPassenger(passenger);
	}

	// ---------------------------------------------------------------- resto do comportamento de veículo

	@Override
	public float maxUpStep() {
		return 1.05F; // sobe meio-fio e degraus de 1 bloco
	}

	@Override
	protected double getDefaultGravity() {
		return 0.08;
	}

	@Override
	public boolean canBeCollidedWith(@Nullable Entity other) {
		return true;
	}

	@Override
	public boolean canCollideWith(Entity entity) {
		return (entity.canBeCollidedWith(this) || entity.isPushable()) && !this.isPassengerOfSameVehicle(entity);
	}

	@Override
	public boolean isPushable() {
		return false;
	}

	@Override
	public boolean isPickable() {
		return !this.isRemoved();
	}

	@Override
	protected InterpolationHandler createInterpolationHandler() {
		return LinearInterpolationHandler.create(this, 3);
	}

	@Override
	public Direction getMotionDirection() {
		return this.getDirection();
	}

	@Override
	protected Item getDropItem() {
		return ModItems.SANDERO;
	}

	@Override
	public ItemStack getPickResult() {
		return new ItemStack(ModItems.SANDERO);
	}

	@Override
	protected void addAdditionalSaveData(ValueOutput output) {
	}

	@Override
	protected void readAdditionalSaveData(ValueInput input) {
	}
}
